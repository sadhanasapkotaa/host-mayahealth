export const fontFamilies = {
  latin: {
    regular: "Gilroy-Regular",
    medium: "Gilroy-Medium",
    semiBold: "Gilroy-SemiBold",
    bold: "Gilroy-Bold",
  },
  devanagari: {
    regular: "NotoSansDevanagari-Regular",
    medium: "NotoSansDevanagari-Medium",
    semiBold: "NotoSansDevanagari-SemiBold",
    bold: "NotoSansDevanagari-Bold",
  },
  brandDevanagari: {
    regular: "Aakriti-Regular",
    bold: "Aakriti-Bold",
  },
} as const;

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


export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  card: 22,
  pill: 999,
} as const;

// exact values from the pharmacist prescription-review and enrollment screens.
export const reviewColors = {
  surface: brandColors.white,
  text: brandColors.primary,
  surfaceInfo: "#EEF3F9",
  textSecondary: "#35465C",
  textMuted: "#536377",
  imageSurface: "#F0F3F7",
  border: "#DCE3EB",
  warning: "#805900",
  warningSurface: "#FFF8E5",
  danger: "#AF2424",
  dangerSurface: "#FFF0F0",
  inputBorder: "#8191A5",
  inputText: "#182F50",
  enrollmentBorder: "#A8B6C7",
  overlay: "rgba(10,25,44,0.4)",
} as const;

export const semanticColors = {
  background: LightTheme.background,
  foreground: LightTheme.text,
  card: LightTheme.surface,
  "card-foreground": LightTheme.text,
  popover: LightTheme.surface,
  "popover-foreground": LightTheme.text,
  primary: LightTheme.primary,
  "primary-foreground": LightTheme.textOnNavy,
  brand: LightTheme.header,
  "brand-deep": "#152745",
  "brand-foreground": LightTheme.textOnNavy,
  "brand-muted": LightTheme.tabBarInactive,
  "brand-border": withAlpha(LightTheme.textOnNavy, 0.22),
  "toggle-surface": withAlpha(LightTheme.textOnNavy, 0.14),
  "toggle-border": withAlpha(LightTheme.textOnNavy, 0.28),
  secondary: LightTheme.backgroundElement,
  "secondary-foreground": LightTheme.text,
  muted: LightTheme.background,
  "muted-foreground": LightTheme.textSecondary,
  "text-muted": LightTheme.textMuted,
  accent: LightTheme.accent,
  "accent-foreground": LightTheme.textOnAccent,
  "accent-soft": LightTheme.accentSoft,
  action: LightTheme.accent,
  "action-foreground": LightTheme.textOnAccent,
  link: LightTheme.text,
  destructive: LightTheme.error,
  "destructive-foreground": LightTheme.textOnNavy,
  "danger-soft": LightTheme.errorSoft,
  success: LightTheme.success,
  "success-soft": LightTheme.successSoft,
  warning: LightTheme.warning,
  "warning-foreground": reviewColors.warning,
  "warning-soft": LightTheme.warningSoft,
  info: LightTheme.info,
  "info-soft": LightTheme.infoSoft,
  border: LightTheme.border,
  "border-subtle": LightTheme.borderSubtle,
  input: LightTheme.border,
  ring: LightTheme.primary,
  focus: LightTheme.backgroundElement,
  selected: LightTheme.backgroundSelected,
  overlay: LightTheme.overlay,
  shadow: LightTheme.border,
  transparent: "transparent",
  "image-surface": reviewColors.imageSurface,
} as const;

// Website roles from the Maya component board and final landing-page frame.
export const websiteTokens = {
  "heading-1": "clamp(2.75rem, 5.2vw, 4.375rem)",
  "heading-1-leading": "0.99",
  "heading-2": "clamp(2rem, 3.6vw, 3rem)",
  "heading-2-leading": "1.08",
  "heading-3": "1.3125rem",
  "heading-3-leading": "1.3",
  "heading-4": "1.125rem",
  "heading-4-leading": "1.4",
  "body": "1rem",
  "body-leading": "1.6",
  "small": "0.875rem",
  "small-leading": "1.5",
  "kicker": "0.75rem",
  "control-height": "3rem",
  "radius-control": "999px",
  "radius-card": "1.25rem",
  "content-width": "71.5rem",
  "space-section": "clamp(3.75rem, 7vw, 5.625rem)",
  "error": "var(--destructive)",
  "error-soft": "var(--danger-soft)",
  "success": "var(--success)",
  "focus": "var(--success)",
  "radius-button": "var(--radius-md)",
  "article-heading": "clamp(2.25rem, 4.2vw, 3.5rem)",
  "surface-teal": "var(--success)",
  "hero-background": "var(--brand)"
} as const;
