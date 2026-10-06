import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Colors, Spacing } from "./index";

const palette = Colors.light;

export function Screen({
  children,
  fullBleed = false,
}: {
  children: ReactNode;
  fullBleed?: boolean;
}) {
  return (
    <View style={[styles.screen, fullBleed && styles.fullBleed]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.navy,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  fullBleed: { paddingHorizontal: 0, paddingTop: 0 },
});
