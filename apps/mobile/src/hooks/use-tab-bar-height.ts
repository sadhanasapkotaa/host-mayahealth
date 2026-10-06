import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Keep two-line navigation labels and scrolling content clear at larger text sizes. */
export function useTabBarHeight() {
  const { fontScale } = useWindowDimensions();
  return Math.ceil(80 * Math.max(1, fontScale)) + useSafeAreaInsets().bottom;
}
