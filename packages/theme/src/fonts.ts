// Unicode rendering for UI translations: NotoSansDevanagari is a fully
// OpenType-compliant Unicode Devanagari font (proper conjuncts, matras,
// half-forms). NotoSansDevanagari assets are loaded per-app from each
// mobile app's `assets/fonts/` (avoids require resolution issues when
// the shared package can't find them via relative paths).
// Aakriti ("brandDevanagari") is kept as a legacy custom-encoded display
// font for brand/marketing text — never use it with Unicode translations.
export const fontFamilies = {
  latin: {
    regular: "Gilroy-Regular",
    medium: "Gilroy-Medium",
    semiBold: "Gilroy-SemiBold",
    bold: "Gilroy-Bold",
  },
  devanagari: {
    regular: "NotoSansDevanagari-Regular",
    bold: "NotoSansDevanagari-Bold",
  },
  brandDevanagari: {
    regular: "Aakriti-Regular",
    bold: "Aakriti-Bold",
  },
} as const;

export const fontAssets = {
  [fontFamilies.latin.regular]:
    require("../../brand-assets/assets/fonts/Gilroy-Regular.ttf"),
  [fontFamilies.latin.medium]:
    require("../../brand-assets/assets/fonts/Gilroy-Medium.ttf"),
  [fontFamilies.latin.semiBold]:
    require("../../brand-assets/assets/fonts/Gilroy-SemiBold.ttf"),
  [fontFamilies.latin.bold]:
    require("../../brand-assets/assets/fonts/Gilroy-Bold.ttf"),
  [fontFamilies.brandDevanagari.regular]:
    require("../../brand-assets/assets/fonts/Aakriti-Regular.ttf"),
  [fontFamilies.brandDevanagari.bold]:
    require("../../brand-assets/assets/fonts/Aakriti-Bold.ttf"),
} as const;
