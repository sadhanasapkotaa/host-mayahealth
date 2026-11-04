import { useState, type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export function SettingsRow({
  icon,
  label,
  value,
  hint,
  onPress,
  destructive = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  value?: string;
  hint?: string;
  onPress?: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const interactive = Boolean(onPress);
  const tint = destructive ? colors.destructive : colors.primary;
  return (
    <Pressable
      accessibilityRole={interactive ? "button" : "text"}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={!interactive || disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.row,
        pressed && interactive && styles.pressed,
        disabled && styles.disabled,
        focused && styles.focus,
      ]}
    >
      <View style={[styles.icon, destructive && styles.destructiveIcon]}>
        <Ionicons name={icon} size={22} accessible={false} color={tint} />
      </View>
      <Text style={[styles.label, destructive && { color: colors.destructive }]}>
        {label}
      </Text>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {interactive ? (
        <Ionicons
          name="chevron-forward"
          accessible={false}
          size={18}
          color={colors.textSecondary}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 60,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  destructiveIcon: { backgroundColor: colors.errorSoft },
  label: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  value: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.5 },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: -2 },
});
