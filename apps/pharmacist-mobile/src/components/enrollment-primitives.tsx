import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { fontFamilies, withAlpha } from "@mayahealth/theme";
import type { ComponentProps, ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Colors, Fonts, Spacing, radius } from "@/constants/theme";
import { logoHorizontalInverse } from "@mayahealth/brand-assets";
import { useLanguage } from "@/lib/language-context";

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
  tone = "default",
  onBack,
}: {
  storeName: string;
  eyebrow?: string;
  tone?: "default" | "inverse";
  onBack?: () => void;
}) {
  const { t } = useLanguage();
  const brand = (
    <View
      style={[
        styles.header,
        tone === "default" && styles.brandedHeader,
        onBack && styles.pageHeaderBrand,
      ]}
    >
      <Image
        source={logoHorizontalInverse}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel={t("Maya Health logo")}
      />
      <View style={styles.brandText}>
        <Text style={[styles.storeName, styles.inverseStoreName]}>
          {storeName}
        </Text>
        {eyebrow ? (
          <Text style={[styles.eyebrow, styles.inverseEyebrow]}>{eyebrow}</Text>
        ) : null}
      </View>
    </View>
  );

  if (onBack) {
    return (
      <View style={styles.pageHeader}>
        {brand}
        <BackButton onPress={onBack} />
      </View>
    );
  }

  return brand;
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={onPress}
      style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name="arrow-left"
        size={19}
        color={palette.accent}
      />
      <Text style={styles.backButtonLabel}>Back</Text>
    </Pressable>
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
  const { t } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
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
  const { t } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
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
  onLightSurface = false,
  leadingIcon,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad" | "number-pad";
  maxLength?: number;
  secureTextEntry?: boolean;
  /** Set when the field sits on a light card instead of the navy screen. */
  onLightSurface?: boolean;
  leadingIcon?: ComponentProps<typeof MaterialCommunityIcons>["name"];
}) {
  const { t } = useLanguage();
  const input = (
    <TextInput
      accessibilityLabel={t(label)}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={palette.textSecondary}
      keyboardType={keyboardType}
      maxLength={maxLength}
      secureTextEntry={secureTextEntry}
      style={[styles.input, leadingIcon && styles.inputBare]}
    />
  );

  return (
    <View style={styles.field}>
      <Text
        style={[styles.fieldLabel, onLightSurface && styles.fieldLabelOnLight]}
      >
        {label}
      </Text>

      {leadingIcon ? (
        <View style={styles.inputShell}>
          <MaterialCommunityIcons
            name={leadingIcon}
            size={22}
            color={palette.textSecondary}
          />
          {input}
        </View>
      ) : (
        input
      )}
    </View>
  );
}

export function Notice({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "success" | "neutral";
}) {
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.notice,
        tone === "success" && styles.successNotice,
        tone === "neutral" && styles.neutralNotice,
      ]}
    >
      <Text
        style={[
          styles.noticeText,
          tone === "success" && styles.successNoticeText,
          tone === "neutral" && styles.neutralNoticeText,
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

export function Progress({ step }: { step: number }) {
  const { t } = useLanguage();
  return (
    <View accessibilityLabel={t(`Step ${step} of 4`)} style={styles.progress}>
      <View style={[styles.progressFill, { width: `${step * 25}%` }]} />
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
  enrollment: { flex: 1, width: "100%", maxWidth: 840, alignSelf: "center" },
  header: {
    flexDirection: "column",
    paddingVertical: Spacing.two,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  pageHeaderBrand: { flex: 1, marginBottom: 0 },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: Spacing.one,
  },
  backButtonLabel: {
    color: palette.accent,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  brandedHeader: {
    backgroundColor: palette.navy,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
  },
  logo: { width: 175, height: 32, marginBottom: Spacing.two },
  brandText: { gap: 2 },
  storeName: {
    fontFamily: Fonts.sans,
    color: palette.text,
    fontSize: 20,
    fontWeight: "700",
  },
  eyebrow: {
    color: palette.textSecondary,
    fontSize: 13,
    marginTop: 2,
    fontFamily: fontFamilies.latin.regular,
  },
  inverseStoreName: { color: palette.textOnNavy },
  inverseEyebrow: { color: palette.textOnNavy, opacity: 0.78 },
  progress: {
    height: 5,
    backgroundColor: "rgba(248, 246, 239, 0.24)",
    borderRadius: 5,
    overflow: "hidden",
    marginVertical: Spacing.three,
  },
  progressFill: { height: "100%", backgroundColor: palette.accent },
  primaryButton: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
  },
  primaryLabel: {
    color: palette.textOnAccent,
    fontSize: 17,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  secondaryButton: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
  },
  secondaryLabel: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: fontFamilies.latin.semiBold,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  field: { gap: Spacing.two },
  fieldLabel: {
    color: palette.textOnNavy,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  fieldLabelOnLight: {
    color: palette.text,
  },
  input: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: Spacing.three,
    color: palette.text,
    fontSize: 19,
    backgroundColor: palette.surface,

    fontFamily: fontFamilies.latin.regular,
  },
  inputShell: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: Spacing.three,
    backgroundColor: palette.surface,
  },
  inputBare: {
    flex: 1,
    borderWidth: 0,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
  },
  notice: {
    padding: Spacing.three,
    borderRadius: radius.md,
    backgroundColor: palette.errorSoft,
    borderWidth: 1,
    borderColor: palette.error,
  },
  successNotice: {
    backgroundColor: palette.surface,
    borderColor: palette.success,
  },
  neutralNotice: {
    backgroundColor: withAlpha(palette.cream, 0.12),
    borderColor: withAlpha(palette.cream, 0.28),
  },
  noticeText: {
    color: palette.error,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fontFamilies.latin.regular,
  },
  successNoticeText: {
    color: palette.success,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fontFamilies.latin.regular,
  },
  neutralNoticeText: {
    color: palette.textOnNavy,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fontFamilies.latin.regular,
  },
});
