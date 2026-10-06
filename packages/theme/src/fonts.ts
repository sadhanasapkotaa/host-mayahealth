import { fontFamilies } from "./tokens";
export { fontFamilies } from "./tokens";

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
