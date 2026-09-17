import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Colors, Fonts, Spacing } from "@/constants/theme";

const palette = Colors.light;

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export function EnrollmentScreen({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <View style={styles.enrollment}>{children}</View>
    </Screen>
  );
}

export function Header({
  storeName,
  eyebrow,
}: {
  storeName: string;
  eyebrow?: string;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.brandMark}>
        <MaterialCommunityIcons name="heart-pulse" size={27} color="#FFFFFF" />
      </View>
      <View>
        <Text style={styles.storeName}>{storeName}</Text>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      </View>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.secondaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  maxLength,
  secureTextEntry = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad" | "number-pad";
  maxLength?: number;
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.textSecondary}
        keyboardType={keyboardType}
        maxLength={maxLength}
        secureTextEntry={secureTextEntry}
        style={styles.input}
      />
    </View>
  );
}

export function Notice({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "success";
}) {
  return (
    <View
      accessibilityRole="alert"
      style={[styles.notice, tone === "success" && styles.successNotice]}
    >
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

export function Progress({ step }: { step: number }) {
  return (
    <View accessibilityLabel={`Step ${step} of 4`} style={styles.progress}>
      <View style={[styles.progressFill, { width: `${step * 25}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  enrollment: { flex: 1, width: "100%", maxWidth: 840, alignSelf: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#117B68",
    alignItems: "center",
    justifyContent: "center",
  },
  brandMarkText: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 32,
  },
  storeName: {
    fontFamily: Fonts.sans,
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
  },
  eyebrow: { color: palette.textSecondary, fontSize: 13, marginTop: 2 },
  progress: {
    height: 5,
    backgroundColor: palette.backgroundElement,
    borderRadius: 5,
    overflow: "hidden",
    marginVertical: Spacing.three,
  },
  progressFill: { height: "100%", backgroundColor: "#0E7490" },
  primaryButton: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: "#008F87",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
  },
  primaryLabel: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  secondaryButton: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
  },
  secondaryLabel: { color: palette.text, fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  field: { gap: Spacing.two },
  fieldLabel: { color: palette.text, fontSize: 15, fontWeight: "700" },
  input: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    color: palette.text,
    fontSize: 19,
    backgroundColor: "#FFFFFF",
  },
  notice: {
    padding: Spacing.three,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  successNotice: { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" },
  noticeText: { color: "#991B1B", fontSize: 15, lineHeight: 22 },
});
