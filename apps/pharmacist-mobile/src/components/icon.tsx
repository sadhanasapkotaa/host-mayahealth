import { MaterialCommunityIcons as NativeIcon } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Platform, StyleSheet } from "react-native";

// Icons retain their own font metrics, independently of localized body text.
export const MaterialCommunityIcons = Object.assign(
  function Icon({ style, ...props }: ComponentProps<typeof NativeIcon>) {
    return <NativeIcon {...props} style={[styles.icon, style]} />;
  },
  { glyphMap: NativeIcon.glyphMap },
);

const styles = StyleSheet.create({
  icon: {
    flexShrink: 0,
    // Leave room for the icon font's descenders on iOS.
    paddingVertical: Platform.OS === "ios" ? 2 : 0,
  },
});
