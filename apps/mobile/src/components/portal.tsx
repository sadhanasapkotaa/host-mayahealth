import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "@mayahealth/theme/components";
import { fontFamilies } from "@mayahealth/theme";
import { colors, radius } from "@/constants/theme";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
export function PortalPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Screen fullBleed>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={portalStyles.content}
          >
            <Text style={portalStyles.title}>{title}</Text>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
export function Action({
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
      disabled={disabled}
      onPress={onPress}
      style={[portalStyles.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={portalStyles.buttonText}>{label}</Text>
    </Pressable>
  );
}
export function Input({
  label,
  value,
  onChangeText,
  numeric = false,
  secure = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  numeric?: boolean;
  secure?: boolean;
  disabled?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={portalStyles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        value={value}
        onChangeText={onChangeText}
        style={portalStyles.input}
        keyboardType={numeric ? "decimal-pad" : "default"}
        secureTextEntry={secure}
        autoCapitalize="none"
      />
    </View>
  );
}
export const portalStyles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 120, gap: 16 },
  title: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 30,
    color: colors.text,
  },
  card: {
    padding: 16,
    gap: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { fontFamily: fontFamilies.latin.medium, color: colors.text },
  text: { fontFamily: fontFamilies.latin.regular, color: colors.text },
  muted: {
    fontFamily: fontFamilies.latin.regular,
    color: colors.textSecondary,
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 48,
    padding: 12,
    fontFamily: fontFamilies.latin.regular,
    color: colors.text,
    backgroundColor: colors.card,
  },
  button: {
    minHeight: 44,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: fontFamilies.latin.semiBold,
    color: colors.primaryForeground,
  },
  error: { fontFamily: fontFamilies.latin.regular, color: colors.error },
});
