import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { fontFamilies, withAlpha, reviewColors } from "@mayahealth/theme";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@/components/icon";

import { Colors, Spacing, radius } from "@/constants/theme";
import { logoHorizontalInverse } from "@mayahealth/brand-assets";
import { useLanguage } from "@/lib/language-context";
import { Action } from "./ui";

const palette = Colors.light;

export function Screen({
  children,
  fullBleed = false,
  keyboardAvoiding = true,
}: {
  children: ReactNode;
  fullBleed?: boolean;
  keyboardAvoiding?: boolean;
}) {
  return (
    <View style={[styles.screen, fullBleed && styles.fullBleed]}>
      <KeyboardAvoidingView
        enabled={keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[styles.screenContent, fullBleed && styles.fullBleedContent]}
      >
        {children}
      </KeyboardAvoidingView>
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
  tone = "default",
  onBack,
}: {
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
        accessibilityLabel={t(
          "pharmacist-enrollment-primitives:maya_health_logo_defa9f",
        )}
      />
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
      accessibilityLabel="pharmacist-enrollment-primitives:go_back_e84712"
      onPress={onPress}
      style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name="arrow-left"
        size={19}
        color={palette.accent}
      />
      <Text style={styles.backButtonLabel}>
        {"pharmacist-enrollment-primitives:back_b52b36"}
      </Text>
    </Pressable>
  );
}

export function PrimaryButton(props: Parameters<typeof Action>[0]) {
  return <Action {...props} />;
}
export function SecondaryButton(props: Parameters<typeof Action>[0]) {
  return <Action {...props} variant={props.variant ?? "secondary"} />;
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
  compact = false,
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
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const input = (
    <TextInput
      accessibilityLabel={t(label)}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={palette.textSecondary}
      keyboardType={keyboardType}
      maxLength={maxLength}
      secureTextEntry={secureTextEntry && !passwordVisible}
      autoCapitalize={secureTextEntry ? "none" : undefined}
      autoCorrect={secureTextEntry ? false : undefined}
      style={[
        styles.input,
        compact && { minWidth: 0 },
        (leadingIcon || secureTextEntry) && styles.inputBare,
      ]}
    />
  );

  return (
    <View style={[styles.field, compact && { flex: 1, minWidth: 0 }]}>
      <Text
        style={[styles.fieldLabel, onLightSurface && styles.fieldLabelOnLight]}
      >
        {label}
      </Text>

      {leadingIcon || secureTextEntry ? (
        <View style={styles.inputShell}>
          {leadingIcon ? (
            <MaterialCommunityIcons
              name={leadingIcon}
              size={22}
              color={palette.textSecondary}
            />
          ) : null}
          {input}
          {secureTextEntry ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                passwordVisible
                  ? "common:hide_password"
                  : "common:show_password"
              }
              accessibilityState={{ selected: passwordVisible }}
              onPress={() => setPasswordVisible((visible) => !visible)}
              style={{
                backgroundColor: palette.backgroundElement,
                borderRadius: radius.sm,
                minWidth: 48,
                minHeight: 48,
                flexShrink: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons
                name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={palette.textSecondary}
              />
            </Pressable>
          ) : null}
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
      accessibilityRole={tone === "error" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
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
    <View
      accessibilityLabel={t(
        uiMessage("pharmacist-enrollment-primitives:step_value_of_4_37ed14", {
          v0: step,
        }),
      )}
      style={styles.progress}
    >
      <View style={[styles.progressFill, { width: `${step * 25}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.header,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.three,
  },
  fullBleed: { paddingHorizontal: 0, paddingTop: 0 },
  screenContent: { flex: 1, width: "100%", maxWidth: 800, alignSelf: "center" },
  fullBleedContent: { maxWidth: undefined },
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
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: withAlpha(palette.textOnNavy, 0.28),
    backgroundColor: withAlpha(palette.textOnNavy, 0.12),
    borderRadius: radius.md,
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
    backgroundColor: palette.header,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
  },
  logo: { width: 190, height: 35, marginBottom: Spacing.two },
  progress: {
    height: 5,
    backgroundColor: withAlpha(Colors.light.textOnNavy, 0.24),
    borderRadius: 5,
    overflow: "hidden",
    marginVertical: Spacing.three,
  },
  progressFill: { height: "100%", backgroundColor: palette.accent },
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
    minHeight: Platform.OS === "ios" ? 52 : 48,
    borderWidth: 1,
    borderColor: reviewColors.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 14 : 12,
    color: palette.text,
    fontSize: 16,
    lineHeight: 24,
    backgroundColor: palette.surface,

    fontFamily: fontFamilies.latin.regular,
  },
  inputShell: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: reviewColors.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: Spacing.three,
    backgroundColor: palette.surface,
  },
  inputBare: {
    flex: 1,
    minWidth: 0,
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
    backgroundColor: withAlpha(palette.background, 0.12),
    borderColor: withAlpha(palette.background, 0.28),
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
