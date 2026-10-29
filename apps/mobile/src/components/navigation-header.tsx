import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@mayahealth/theme";
import { textStyles } from "./ui";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "./localized-text";

const colors = Colors.light;
export function NavigationHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="common:back"
        onPress={onBack}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={({ pressed }) => [
          styles.back,
          pressed && { opacity: 0.7 },
          focused && styles.focus,
        ]}
      >
        <Ionicons name="chevron-back" size={25} color={colors.primary} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={styles.balance} accessible={false} />
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    width: "100%",
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...textStyles.heading,
    flex: 1,
    textAlign: "center",
    paddingVertical: 8,
  },
  balance: { width: 48 },
  focus: { outlineWidth: 2, outlineColor: colors.primary },
});
