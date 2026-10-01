export const fontFamilies = {
  latin: {
    regular: "Gilroy-Regular",
    medium: "Gilroy-Medium",
    semiBold: "Gilroy-SemiBold",
    bold: "Gilroy-Bold",
  },
  devanagari: {
    regular: "Aakriti-Regular",
    bold: "Aakriti-Bold",
  },
} as const;

export const fontAssets = {
  [fontFamilies.latin
    .regular]: require("../../brand-assets/assets/fonts/Gilroy-Regular.ttf"),
  [fontFamilies.latin
    .medium]: require("../../brand-assets/assets/fonts/Gilroy-Medium.ttf"),
  [fontFamilies.latin
    .semiBold]: require("../../brand-assets/assets/fonts/Gilroy-SemiBold.ttf"),
  [fontFamilies.latin
    .bold]: require("../../brand-assets/assets/fonts/Gilroy-Bold.ttf"),
  [fontFamilies.devanagari
    .regular]: require("../../brand-assets/assets/fonts/Aakriti-Regular.ttf"),
  [fontFamilies.devanagari
    .bold]: require("../../brand-assets/assets/fonts/Aakriti-Bold.ttf"),
} as const;
