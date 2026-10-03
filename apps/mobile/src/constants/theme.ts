import { Colors, Spacing } from "@mayahealth/theme";

export {
  Palette,
  StatusColors,
  withAlpha,
  Colors,
  BrandFontNames,
  Fonts,
  Typography,
  Spacing,
  BottomTabInset,
  MaxContentWidth,
  MaxMobileContentWidth,
  radius,
  type ThemeColor,
} from "@mayahealth/theme";

// `export { X } from "mod"` re-exports without introducing a local binding, so
// X cannot be referenced below. The separate import above is what makes these
// two lines resolve -- without it every route under (app) threw
// "ReferenceError: Spacing is not defined" during SSR.
export const spacing = Spacing;
export const colors = Colors.light;
